import type { Kit } from '../kit';
import { buildCrew } from './top/crew';
import { buildFloss } from './top/floss';
import { buildLanterns } from './top/lanterns';
import { buildLate } from './top/late';
import { buildPicnic } from './top/picnic';
import { buildSlide } from './top/slide';
import { buildSpring } from './top/spring';

/** De Kokosberg: onderweg naar de finish is iedereen bezig met het feest van vanavond. */
export function buildTop(kit: Kit) {
  buildLate(kit);
  buildPicnic(kit);
  buildSpring(kit);
  buildSlide(kit);
  buildLanterns(kit);
  buildFloss(kit);
  buildCrew(kit);
}
