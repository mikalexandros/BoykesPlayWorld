import type { Kit } from '../kit';
import { buildMine } from './grot/mijn';
import { buildOrgan } from './grot/orgel';
import { buildHall } from './grot/zaal';

/** Kristalgrot en de rug erboven. */
export function buildGrot(kit: Kit) { for (const build of [buildHall, buildOrgan, buildMine]) build(kit); }
