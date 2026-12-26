import { Bone, Group } from 'three';
import { lerp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import type { Kit } from '../kit';
import { MAT } from '../materials';
import { assemble, frame, Works } from '../motion/works';
import { boats, bottle, moored } from './zee/boten';
import { dolphins, fish, whale, type Act, type Spot } from './zee/dieren';
import { buoys, piles } from './zee/palen';
import { buildWheel } from './zee/reuzenrad';
import { Foam } from './zee/schuim';
import { jetty } from './zee/steiger';
import { buildLighthouse } from './zee/vuurtoren';

const EAST = Math.PI / 2, WEST = -EAST;
/** Waar er iets boven water kan komen: op plekken die de speler vanaf het pad ziet, ver genoeg van land en van de vaarroutes. */
const SPOTS: Record<'whale' | 'dolphins' | 'fish', readonly Spot[]> = {
  whale: [{ x: -21.5, z: 23.4, yaw: WEST }, { x: -58, z: -4.5, yaw: 0.2 }, { x: -66, z: -47, yaw: 2.4 }],
  dolphins: [{ x: -26.5, z: 23.6, yaw: EAST }, { x: -58, z: -14, yaw: 0 }, { x: -11, z: 9.2, yaw: EAST }, { x: -61, z: -30, yaw: Math.PI }],
  fish: [{ x: -26, z: 26, yaw: EAST }, { x: -16.5, z: 26.4, yaw: WEST }, { x: -11, z: 50.6, yaw: WEST }, { x: -19, z: 47.6, yaw: 2.6 }, { x: -27.5, z: 4, yaw: EAST }, { x: -35.5, z: 2.6, yaw: 2.2 }, { x: -55, z: -7, yaw: 0.4 }, { x: 0, z: 9, yaw: WEST }],
};

/** Op zee: het parasolrad, boten en boeien, het steigertje bij START, walvis en dolfijnen, en post in een fles. */
export function buildZee(kit: Kit) {
  const foam = new Foam(52), bones: Bone[] = [], w = new Works(bones), sea = new Group(), animal = () => { const b = new Bone(); sea.add(b); return b; };
  buildWheel(kit, foam); buildLighthouse(kit, foam); jetty(kit, foam);
  const acts: Record<keyof typeof SPOTS, Act> = { whale: whale(kit, w, foam, animal()), dolphins: dolphins(kit, w, foam, animal()), fish: fish(kit, w, foam, animal()) };
  piles(w, foam, animal()); sea.add(...boats(kit, w, foam), moored(kit, w, foam), ...buoys(kit, w, foam), bottle(kit, w, foam, -9.4, 49.4, 0.7), bottle(kit, w, foam, -53.5, 3.4, 2.2));
  kit.scene.add(foam, sea, assemble(w.build(), MAT.solid, frame(bones)));

  // Nooit twee dingen tegelijk, en na elk optreden rust. Een vis kan altijd, de walvis is zeldzaam.
  const order = ['fish', 'whale', 'fish', 'dolphins', 'fish'] as const; let turn = 0, rest = 4, now: Act | null = null;
  kit.animate((dt) => {
    if (dt && now && !now.run(dt)) { now = null; rest = lerp(4, 9, Math.random()); }
    if (dt && !now && (rest -= dt) < 0 && !kit.wide) {
      const name = order[turn % order.length], seen = SPOTS[name].filter((s) => foam.sees(s.x, s.z, 1)); turn++; rest = 1.5;
      if (seen.length && !(reducedMotion() && name !== 'whale')) { now = acts[name]; now.start(seen[Math.floor(Math.random() * seen.length)]); }
    }
    foam.update();
  });
}
