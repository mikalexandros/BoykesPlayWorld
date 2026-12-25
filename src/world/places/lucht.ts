import type { Kit } from '../kit';
import { islets } from './lucht/eilandjes';
import { airship } from './lucht/luchtschip';
import { birds } from './lucht/vogels';

/** In de lucht: zweefeilandjes, het luchtschip met zijn spandoek, en vogels. */
export function buildLucht(kit: Kit) { islets(kit); airship(kit); birds(kit); }
