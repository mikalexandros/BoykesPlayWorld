import type { Kit } from '../kit';
import { boomhut } from './jungle/boomhut';
import { slaper } from './jungle/slaper';
import { slingers } from './jungle/slingers';
import { snelpost } from './jungle/snelpost';
import { soep } from './jungle/soep';

/** Slingerjungle: soepkeuken, slaper op de wachter, slingerploeg, slakkenpost, en de reuzenboomhut. */
export function buildJungle(kit: Kit) { for (const build of [boomhut, soep, slaper, slingers, snelpost]) build(kit); }
