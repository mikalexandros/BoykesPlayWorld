import type { Kit } from '../kit';
import { buildSpring } from './top/spring';

/** De Kokosberg: onderweg naar de finish is iedereen bezig met het feest van vanavond. */
export function buildTop(kit: Kit) {
  buildSpring(kit);
}
