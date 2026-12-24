import type { Kit } from '../kit';
import { buildLeak } from './kloof/bootje';
import { buildMill } from './kloof/molen';
import { buildCrew } from './kloof/ploeg';
import { buildFlock } from './kloof/schapen';
import { buildAnglers } from './kloof/vissers';

/** Donderkloof: de Wolkenmolen onder de waterval, de brugploeg, de vissers, de schapen op hun richel en een bootje dat lekt. */
export function buildKloof(kit: Kit) { for (const build of [buildMill, buildCrew, buildAnglers, buildFlock, buildLeak]) build(kit); }
