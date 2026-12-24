import type { Kit } from '../kit';
import { aankomst } from './strand/aankomst';
import { band } from './strand/band';
import { friet } from './strand/friet';
import { redder } from './strand/redder';

/** Zonnestrand: aankomst, frietkraam, band, zandkasteel, zwemmers. */
export function buildStrand(kit: Kit) { for (const build of [aankomst, redder, friet, band]) build(kit); }
