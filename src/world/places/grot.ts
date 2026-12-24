import type { Kit } from '../kit';
import { buildBlanket } from './grot/deken';
import { buildLost } from './grot/graver';
import { buildMine } from './grot/mijn';
import { buildOrgan } from './grot/orgel';
import { buildPicnic } from './grot/picknick';
import { buildKites } from './grot/vliegers';
import { buildSnooze } from './grot/wekker';
import { buildHall } from './grot/zaal';

/** Kristalgrot (orgel, mijn, verdwaalde mol, langslaper) en de rug erboven (vliegers, picknick, schapen onder één deken). */
export function buildGrot(kit: Kit) { for (const build of [buildHall, buildOrgan, buildMine, buildLost, buildSnooze, buildKites, buildPicnic, buildBlanket]) build(kit); }
