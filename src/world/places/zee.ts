import type { Kit } from '../kit';
import { buildWheel } from './zee/reuzenrad';
import { Foam } from './zee/schuim';

/** Op zee: het parasolrad, zeilbootjes, walvis en dolfijnen, en post in een fles. */
export function buildZee(kit: Kit) {
  const foam = new Foam(24); kit.scene.add(foam);
  buildWheel(kit, foam);
  kit.animate(() => foam.update());
}
