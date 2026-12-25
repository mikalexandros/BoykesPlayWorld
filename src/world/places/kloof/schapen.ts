import { Color, Group, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { lerp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import { flowers, FLORA, grassTuft, rock } from '../../flora';
import { merge, placed } from '../../geo';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { BEAM, BLUE, DARK, PILE, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { butte } from './land';
import { keys, spring, visitor } from './ritme';

/** Richel in de rechterwand: links lopen de schapen hun rondje, rechts zit de herder bij zijn telraam. */
const TOP = 7, WEST = 54.3, EAST = 56.5, FRONT = 7.5, R = 0.65, LANE = EAST - WEST, LAP = 2 * LANE + 2 * Math.PI * R, HURDLE = 1.15, FLOCK = 4;
/** Eén telling: lopen, stilstaan omdat de herder slaapt, en de stoot waarmee hij de tel kwijt is. */
const EVERY = 14.5, WALK = 8.6, SOFT = 0.7, BUMP = 11.7;
/** Waar nummer `i` begint, en waar hij afzet voor de horde. */
const start = (i: number) => 0.25 - i / FLOCK * LAP, JUMP = HURDLE - 0.62;

/** Plek en richting op het rondje, `d` in wereldmaat; de eerste rechte lijn gaat naar het oosten, over de horde. */
function lane(d: number, out: Vector3): number {
  d = ((d % LAP) + LAP) % LAP; const turn = Math.PI * R;
  if (d < LANE) { out.set(WEST + d, TOP, FRONT); return Math.PI / 2; }
  if ((d -= LANE) < turn) { const a = d / R; out.set(EAST + Math.sin(a) * R, TOP, FRONT - R + Math.cos(a) * R); return Math.PI / 2 + a; }
  if ((d -= turn) < LANE) { out.set(EAST - d, TOP, FRONT - 2 * R); return Math.PI * 1.5; }
  const a = (d - LANE) / R; out.set(WEST - Math.sin(a) * R, TOP, FRONT - R - Math.cos(a) * R); return Math.PI * 1.5 + a;
}
/** Eén ronde die zacht begint en zacht stopt. */
const round = (t: number) => (t < SOFT ? t * t / (2 * SOFT) : t < WALK - SOFT ? t - SOFT / 2 : WALK - SOFT - Math.max(0, WALK - t) ** 2 / (2 * SOFT)) / (WALK - SOFT);

/** Schaapjes tellen: bij elke sprong schuift er een kraal op, tot de herder er zelf van in slaap valt en alles opnieuw moet. */
export function buildFlock(kit: Kit) {
  const place = kit.place(56.4, 6.4, 4.4, { y: TOP + 0.6 }), j = new Joiner(); place.add(butte(kit, 56.5, 5.9, { top: TOP, foot: -1.4, w: 3.3, d: 2.35, seed: 3 }));
  // De horde staat schuin, zodat je hem vanaf het pad van voren ziet
  j.at({ x: WEST + HURDLE, y: TOP, z: FRONT, ry: 0.72 }, () => {
    for (const z of [-0.62, 0.62]) { j.block(0.19, 0.8, 0.19, WHITE, { y: 0.36, z }, 0.05); j.blob(V(0, 0.82, z), 0.13, () => new Color(YELLOW), { n: 5, m: 8 }); }
    for (const [y, hex] of [[0.26, WHITE], [0.56, RED]]) j.block(0.11, 0.18, 1.2, hex, { y }, 0.04);
  });
  const seat = V(58.95, TOP, 7.05); j.block(1.0, 0.44, 0.8, PILE, { ...seat, y: TOP + 0.22, ry: -0.3 }, 0.1); j.block(1.06, 0.1, 0.86, RED, { ...seat, y: TOP + 0.47, ry: -0.3 }, 0.05);
  const still = new Mesh(j.build(), MAT.prop), green = new Mesh(merge([
    ...([[53.6, 8.0, 1.1, 1], [57.6, 8.05, 1.25, 2], [55.5, 4.5, 1.3, 3], [59.4, 7.7, 1, 1]] as const).map(([x, z, s, k]) => placed(grassTuft(k), [x, TOP - 0.03, z], x, s)),
    ...([[54.2, 4.9, 1.2, 0xffffff, 0xf8f4eb], [58.0, 7.95, 1.1, 0xec7e71, 0xf2e7d9]] as const).map(([x, z, s, a, b], i) => placed(flowers([a, a, b], i + 4), [x, TOP - 0.03, z], x, s)), placed(rock(2, 0xb35045, 0xe1b988), [53.75, TOP - 0.15, 5.4], 1, 0.75),
  ]), FLORA);

  // Telraam: boven vaste kralen, onder vier schaapjes die meetellen
  const frame = new Group(), f = new Joiner(), bead = new Joiner(), w = 1.9; frame.position.set(58.75, TOP, 5.75); frame.rotation.y = -0.1;
  for (const s of [-1, 1]) { f.block(0.2, 2.0, 0.22, WOOD, { x: s * w / 2, y: 0.95 }, 0.06); f.block(0.3, 0.16, 0.8, DARK, { x: s * w / 2, y: 0.08 }, 0.05); }
  f.block(w + 0.5, 0.24, 0.28, BEAM, { y: 2.0 }, 0.08); for (const y of [0.92, 1.52]) f.turned([[0.045, -w / 2], [0.045, w / 2]], shade(WHITE, 0.8), { y, rz: Math.PI / 2 }, 8);
  for (const [i, hex] of [RED, YELLOW, BLUE].entries()) f.turned([[0, -0.13], [0.15, -0.12], [0.24, 0], [0.15, 0.12], [0, 0.13]], hex, { x: -0.62 + i * 0.29, y: 1.52, rz: Math.PI / 2 }, 14);
  bead.blob(V(0, 0, 0), [0.125, 0.26, 0.26], () => new Color(WHITE), { n: 8, m: 14 }); bead.blob(V(0, -0.02, 0.23), [0.085, 0.12, 0.07], () => new Color(0x54616b), { n: 6, m: 10 });
  const beads = new InstancedMesh(bead.build(), MAT.prop, FLOCK), rack = new Mesh(f.build(), MAT.prop), slot = new Matrix4(); beads.frustumCulled = false; frame.add(rack, place.detail(beads, 110));
  for (const m of [still, rack, beads]) m.castShadow = m.receiveShadow = true; green.receiveShadow = true; place.add(still, frame, place.detail(green, 110));

  const herder = kit.life.add('kokko', { at: [seat.x, TOP + 0.52, seat.z], yaw: -0.75, hat: 'strohoed', look: 2, act: 'sit', scale: 1.1 }), sheep = Array.from({ length: FLOCK }, (_, i) => kit.life.add('schaap', { at: [WEST, TOP, FRONT], look: i % 3 === 1 ? 1 : 0, scale: 1.1 }));
  const seen = visitor(44.8, 14.6, 6), was = new Float32Array(FLOCK).fill(1e3), spot = new Vector3(); let last = 0;
  place.animate((dt, time) => {
    const t = time % EVERY, calm = reducedMotion(), far = calm ? 0 : round(t) * LAP, passed = seen(time), asleep = !calm && t > 6.4 && t < BUMP + 0.12, at = (when: number) => !calm && last < when && t >= when;
    for (const [i, s] of sheep.entries()) {
      const d = start(i) + far, face = lane(d, spot), counted = (JUMP - start(i)) / LAP * (WALK - SOFT) + SOFT / 2 + 0.5; s.position.copy(spot);
      s.yaw = t > WALK + 0.2 + i * 0.12 && t < EVERY - 0.9 ? Math.atan2(seat.x - spot.x, seat.z - spot.z) : face;
      if (was[i] < JUMP && d >= JUMP) s.hop(0.62); was[i] = d;
      if (passed > i * 0.13 && passed - dt <= i * 0.13) s.hop(0.3);
      const slid = calm ? 1 : keys(t, [counted, 0, counted + 0.35, 1, BUMP + 0.1, 1, BUMP + 0.45, 0]); beads.setMatrixAt(i, slot.makeTranslation(lerp(0.05 - i * 0.25, 0.7 - i * 0.25, slid), 0.92, 0));
    }
    beads.instanceMatrix.needsUpdate = true; frame.rotation.z = 0.09 * spring(t - BUMP, 15, 3.4);
    // Slaapt hij, dan kijkt de kudde elkaar aan, en stoot de dichtstbijzijnde het telraam om.
    if (at(WALK + 1)) sheep[1].emote('vraag'); if (at(BUMP - 0.32)) sheep[2].hop(0.5); if (at(BUMP + 0.12)) { herder.hop(0.4); herder.emote('uitroep', 1.2); }
    herder.act = asleep ? 'sleep' : passed < 2.4 || (t > BUMP + 1.2 && t < BUMP + 2.4) ? 'wave' : 'sit'; herder.watch = asleep ? null : sheep[Math.min(FLOCK - 1, Math.floor(t / 2.2))].position; last = t;
  });
}
