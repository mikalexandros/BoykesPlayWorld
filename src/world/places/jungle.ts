import type { Kit } from '../kit';
import { boomhut } from './jungle/boomhut';
import { slingers } from './jungle/slingers';
import { snelpost } from './jungle/snelpost';
import { soep } from './jungle/soep';

/** Slingerjungle: slingerploeg, slakkenpost, soepkeuken en de reuzenboomhut. */
export function buildJungle(kit: Kit) { for (const build of [boomhut, slingers, snelpost, soep]) build(kit); }
