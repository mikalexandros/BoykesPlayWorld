import { Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import { FLORA_SOLID, toadstool } from '../../flora';
import type { Kit } from '../../kit';
import { drift, ease } from '../../life/pose';
import { MAT } from '../../materials';
import { BLUE, CREAM, GREEN, RED, shade, WHITE, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { disc, Joiner } from '../../stationKit';
import { keys, visitor } from '../kloof/ritme';

const INK = 0x2b2350, EVERY = 12.5, LOOP = 6.2, UP = V(0, 1, 0);

/** Ruitvlieger van vier banen op een kruis van latten, met een gezicht en een staart vol strikken. `tone`: vier kleuren, met de klok mee vanaf rechtsboven. */
function kite(tone: readonly number[], s: number): Mesh {
  const j = new Joiner(), tip = [[0, 1.25], [0.98, 0.3], [0, -1.35], [-0.98, 0.3]].map(([x, y]) => [x * s, y * s] as const), dark = new Color(INK), string = new Color(WHITE);
  for (let i = 0; i < 4; i++) j.slab([[0, 0.3 * s], tip[(i + 1) % 4], tip[i]], 0.07, tone[i], {}, 0.02);
  j.block(0.09 * s, 2.55 * s, 0.09, shade(CREAM, 0.8), { y: -0.05 * s, z: -0.07 }, 0.03); j.block(1.9 * s, 0.09 * s, 0.09, shade(CREAM, 0.8), { y: 0.3 * s, z: -0.07 }, 0.03);
  for (const x of [-0.25, 0.25]) { j.slab(disc(0.16 * s, 14), 0.05, WHITE, { x: x * s, y: 0.38 * s, z: 0.05 }, 0.01); j.slab(disc(0.09 * s, 12), 0.05, INK, { x: x * s + 0.03, y: 0.36 * s, z: 0.09 }, 0.01); }
  j.tube((t) => V((t - 0.5) * 0.54 * s, (-0.02 - Math.sin(t * Math.PI) * 0.18) * s, 0.07), () => 0.045 * s, () => dark, 8, 6);
  // De staart wappert steeds losser naar het eind
  const tail = (t: number) => V(Math.sin(t * 6.5) * 0.24 * s, (-1.35 - t * 2.1) * s, -t * 0.25); j.tube(tail, () => 0.03, () => string, 18, 5, (_, t) => t * 0.5);
  for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.25; for (const k of [-1, 1]) j.slab([[0, 0], [k * 0.26 * s, k * -0.15 * s], [k * 0.26 * s, k * 0.15 * s]], 0.06, tone[i], { ...tail(t), rz: 0.3 }, 0.015, t * 0.5); }
  const m = new Mesh(j.build(), MAT.prop); m.castShadow = true; return m;
}

/** Vliegeren op de rug: de rode maakt om de zoveel tijd een looping, en de groene hangt al de hele dag in een paddenstoel. */
export function buildKites(kit: Kit) {
  const H = (x: number, z: number) => kit.terrain.height(x, z), place = kit.place(30.8, -22, 7, { y: 14 }), stem = { x: 27.4, z: -24.4 };
  const tree = new Mesh(toadstool(3.3, 0.2, [0x2f45b0, 0x3f86f0, 0xa4e6ff], 0x9fdcff), FLORA_SOLID); tree.position.set(stem.x, H(stem.x, stem.z) - 0.1, stem.z); tree.castShadow = tree.receiveShadow = true;
  const fly = [
    { at: V(29.4, 0, -22.1), sky: V(32.4, 15.9, -20.9), mesh: kite([RED, YELLOW, RED, CREAM], 1.15) },
    { at: V(33.7, 0, -19.9), sky: V(36.2, 15.5, -18.7), mesh: kite([BLUE, CREAM, 0x2fa8ff, YELLOW], 0.85) },
  ];
  const stuck = new Group(), green = kite([GREEN, YELLOW, 0x7fd65a, CREAM], 0.8); green.position.y = -0.9; stuck.position.set(stem.x + 0.5, tree.position.y + 4.35, stem.z + 1.25); stuck.rotation.x = -0.3; stuck.add(green);
  const twine = new InstancedMesh(new CylinderGeometry(0.022, 0.022, 1, 5).translate(0, 0.5, 0), MAT.solid, fly.length), white = new Color(WHITE), m = new Matrix4(), q = new Quaternion(), hand = new Vector3(), knot = new Vector3(), dir = new Vector3(); twine.frustumCulled = false;
  twine.geometry.setAttribute('color', twine.geometry.attributes.normal.clone()); { const c = twine.geometry.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, white.r, white.g, white.b); }
  place.add(tree, stuck, ...fly.map((f) => f.mesh), place.detail(twine, 90));

  const [ace, seed] = fly.map(({ at }, i) => kit.life.add(i ? 'zaadje' : 'kokko', { at: [at.x, H(at.x, at.z), at.z], yaw: 0.95, look: i, hat: i ? 'geen' : 'pet' })), sad = kit.life.add('pinguin', { at: [26.5, H(26.5, -23.1), -23.1], yaw: 1.3, look: 3 });
  const seen = visitor(30, -18.9, 6); let last = 0;
  place.animate((_, time) => {
    const t = time % EVERY, calm = reducedMotion(), at = (when: number) => !calm && last < when && t >= when;
    // Even inhouden, dan in één haal rond, uitzwaaien, en weer stilhangen.
    const turn = calm ? 0 : keys(t, [LOOP - 0.7, 0, LOOP - 0.2, -0.05, LOOP + 1.0, 1.04, LOOP + 1.5, 0.985, LOOP + 1.9, 1]), dip = calm ? 0 : keys(t, [LOOP - 0.9, 0, LOOP - 0.2, -0.7, LOOP + 0.3, 0]);
    for (const [i, f] of fly.entries()) {
      const mine = i ? 0 : turn % 1, a = mine * TAU, gust = calm ? 0 : 1; knot.copy(f.sky); knot.x += drift(time, 6.5, i * 3) * 0.35 * gust; knot.y += drift(time, 4.7, i * 3 + 1) * 0.3 * gust + (i ? 0 : dip);
      if (!i) { knot.x -= Math.sin(a) * 1.25; knot.y += (Math.cos(a) - 1) * -1.25 * ease(clamp(mine * 9)) ; }
      f.mesh.position.copy(knot); f.mesh.rotation.set(0.28, -0.25, -0.35 + drift(time, 5.2, i + 7) * 0.16 * gust + a);
      hand.set(f.at.x + 0.34, H(f.at.x, f.at.z) + 0.62, f.at.z + 0.3); knot.y += 0.25; dir.subVectors(knot, hand); const long = dir.length(); twine.setMatrixAt(i, m.compose(hand, q.setFromUnitVectors(UP, dir.divideScalar(long)), V(1, long, 1)));
    }
    twine.instanceMatrix.needsUpdate = true;
    if (at(LOOP)) ace.hop(0.18); ace.act = t > LOOP + 1.2 && t < LOOP + 3 ? 'cheer' : 'idle'; seed.act = t > LOOP + 1.3 && t < LOOP + 3.1 ? 'clap' : 'idle'; ace.watch = fly[0].mesh.position; seed.watch = t > LOOP - 0.5 && t < LOOP + 3 ? fly[0].mesh.position : fly[1].mesh.position;
    // De pinguïn kan er niet bij. Drie sprongen, elke hoger, en dan zit hij er maar bij.
    for (const [k, when] of [1, 1.8, 2.6].entries()) if (at(when)) sad.hop(0.25 + k * 0.16); if (at(3.5)) sad.emote('druppel');
    { const down = t > 3.3 && t < 11; sad.act = down ? 'sit' : 'idle'; sad.yaw = down ? 0.35 : 1.3; sad.watch = down ? null : stuck.position; } stuck.rotation.z = 0.42 + (calm ? 0 : drift(time, 3.9, 5) * 0.05); if (seen(time) < 0.05) { ace.hop(0.2); sad.emote('vraag'); } last = t;
  });
}
