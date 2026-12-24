import type { Kit } from '../kit';
import { buildMill } from './kloof/molen';
import { buildCrew } from './kloof/ploeg';
import { buildFlock } from './kloof/schapen';
import { buildAnglers } from './kloof/vissers';

/** Donderkloof: de Wolkenmolen onder de waterval, de brugploeg, de vissers en de schapen op de rotsrichels. */
export function buildKloof(kit: Kit) { for (const build of [buildMill, buildCrew, buildAnglers, buildFlock]) build(kit); }
