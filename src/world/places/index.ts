import type { Kit } from '../kit';
import { buildEilanden } from './eilanden';
import { buildGrot } from './grot';
import { buildJungle } from './jungle';
import { buildKloof } from './kloof';
import { buildLucht } from './lucht';
import { buildSchildpad } from './schildpad';
import { buildStrand } from './strand';
import { buildTop } from './top';
import { buildZee } from './zee';

/** Alle taferelen van de archipel: wie waar woont, en wat er vandaag voor het feest gebeurt. */
export function buildPlaces(kit: Kit) { for (const build of [buildStrand, buildJungle, buildKloof, buildGrot, buildEilanden, buildSchildpad, buildTop, buildZee, buildLucht]) build(kit); }
