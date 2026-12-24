import type { Kit } from '../kit';
import { buildDorp } from './eilanden/dorp';
import { buildKoor } from './eilanden/koor';

/** Stroomeilanden: vissersdorp, zeehondenkoor, zwemles en leven onder het rif. */
export function buildEilanden(kit: Kit) {
  buildDorp(kit); buildKoor(kit);
}
