import type { Kit } from '../kit';
import { boomhut } from './jungle/boomhut';

/** Slingerjungle: slingerploeg, slakkenpost, soepkeuken en de reuzenboomhut. */
export function buildJungle(kit: Kit) { for (const build of [boomhut]) build(kit); }
