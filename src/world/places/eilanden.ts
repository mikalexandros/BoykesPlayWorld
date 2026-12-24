import type { Kit } from '../kit';
import { buildDorp } from './eilanden/dorp';
import { buildDuiker } from './eilanden/duiker';
import { buildKoor } from './eilanden/koor';
import { buildRif } from './eilanden/rif';
import { buildVondsten } from './eilanden/vondsten';
import { buildWerf } from './eilanden/werf';
import { buildZwemles } from './eilanden/zwemles';

/** Stroomeilanden: vissersdorp, zeehondenkoor, zwemles en leven onder het rif. */
export function buildEilanden(kit: Kit) {
  buildDorp(kit); buildKoor(kit); buildZwemles(kit); buildRif(kit); buildDuiker(kit); buildWerf(kit); buildVondsten(kit);
}
