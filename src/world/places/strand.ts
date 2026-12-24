import type { Kit } from '../kit';
import { aankomst } from './strand/aankomst';
import { band } from './strand/band';
import { buffetboot } from './strand/buffetboot';
import { friet } from './strand/friet';
import { kasteel } from './strand/kasteel';
import { luchtbed } from './strand/luchtbed';
import { redder } from './strand/redder';

/** Zonnestrand: aankomst, frietkraam, band, zandkasteel, zwemmers. */
export function buildStrand(kit: Kit) { for (const build of [aankomst, redder, friet, band, kasteel, luchtbed, buffetboot]) build(kit); }
