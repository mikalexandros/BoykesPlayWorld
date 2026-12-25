import { Color, Group } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { board, boat, pole, RED, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { bench, Cycle, during, ease, nook, part, raise, sign } from './bench';

/** Drie haastige slagen, dan uithijgen terwijl de stroom hem terugbrengt. */
const ROUND = 8.6, STROKES = 3, EACH = 0.95, GAIN = 0.75;

/** Roeiboot 'Te Laat': een kokko met een veel te groot cadeau, die voor geen meter opschiet. */
export function buildLate(kit: Kit) {
  const o = V(-62.6, 0.12, -36.6), p = kit.place(o.x, o.z, 4.5, { y: 1 }), hull = new Group(), b = bench(), { j, gold } = b, yaw = 0.42; hull.position.copy(o); nook(p).add(hull);
  boat(j, { ry: 0 }, { l: 3.7, w: 1.65, h: 0.86, hex: YELLOW, trim: WHITE, seats: 1 });
  j.at({ x: -1.02, y: 0.36 }, () => { j.block(1.02, 0.92, 1.02, RED, { y: 0.46 }, 0.07); j.block(1.12, 0.2, 1.12, RED, { y: 0.98 }, 0.06, 0.94); }); for (const [w, d] of [[0.24, 1.15], [1.15, 0.24]]) gold.block(w, 1.12, d, 0xf7efe0, { x: -1.02, y: 0.92 }, 0.05);
  for (const s of [-1, 1]) gold.at({ x: -1.02 + s * 0.2, y: 1.6, rz: s * -0.75 }, () => gold.blob(V(0, 0, 0), [0.17, 0.27, 0.14], () => new Color(0xf7efe0), { n: 7, m: 12 }));
  pole(j, 1.55, { x: 1.38, y: 0.3 }, 0.07, WHITE); board(j, { x: 1.38, y: 1.86, z: 0.02, rz: 0.06 }, 1.5, 0.66, 0x2b71aa);
  raise(hull, b); sign(hull, 'TE LAAT', 1.3, 0.5, { x: 1.38, y: 1.86, z: 0.11, rz: 0.06 }, '#2a87d3');

  const blade = new Joiner(); blade.tube((t) => V(0, 0, t * 1.75 - 0.45), () => 0.055, () => new Color(WOOD), 3, 7); blade.block(0.3, 0.08, 0.6, RED, { z: 1.45 }, 0.03); const geo = blade.build(), oars = [1, -1].map((s) => { const m = part(hull, geo); m.position.set(0.2, 0.66, s * 0.72); return [m, s] as const; });
  const who = kit.life.add('kokko', { at: V(0.28, 0.5, 0), on: hull, yaw: 0.75, act: 'sit', hat: 'feestmuts', look: 1, busy: true }), clock = new Cycle(ROUND, 4), splash = V(0, 0, 0);
  p.animate((_, time) => {
    const t = clock.tick(time), calm = reducedMotion(); let ahead = 0;
    for (let i = 0; i < STROKES; i++) ahead += GAIN * ease(during(t, i * EACH + 0.35, i * EACH + EACH)); ahead -= STROKES * GAIN * ease(during(t, STROKES * EACH + 0.6, ROUND)); if (calm) ahead = 0;
    hull.position.set(o.x + Math.cos(yaw) * ahead, o.y + Math.sin(time * 1.4) * 0.05, o.z - Math.sin(yaw) * ahead); hull.rotation.set(Math.sin(time * 1.1) * 0.04, yaw, Math.sin(time * 1.4 + 1) * 0.03);
    const row = t < STROKES * EACH && !calm, k = t / EACH % 1, sweep = row ? k < 0.35 ? 0.6 - 1.2 * ease(k / 0.35) : -0.6 + 1.2 * ease((k - 0.35) / 0.65) : 0.1, dip = row && k >= 0.35 ? 0.34 : 0.02;
    for (const [oar, s] of oars) oar.rotation.set(dip, s > 0 ? sweep : Math.PI - sweep, 0, 'YXZ');
    for (let i = 0; i < STROKES; i++) if (clock.at(i * EACH + 0.4)) for (const s of [1, -1]) kit.puffs.burst(splash.set(0.2 - 0.6, -0.35, s * 1.9).applyEuler(hull.rotation).add(hull.position), { count: 3, size: 0.17, speed: 0.9, up: 0.9, ring: 0.15, life: 0.45, color: 0xecf3f9 });
    if (clock.at(STROKES * EACH + 0.35)) who.emote('druppel', 1.6); who.act = row ? 'cheer' : 'sit';
  });
}
