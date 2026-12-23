import type { Species } from '../index';
import type { Kind } from '../rig';
import { kokko } from './kokko';
import { krab } from './krab';
import { pinguin } from './pinguin';

export const KINDS: Partial<Record<Species, Kind>> = { kokko, krab, pinguin };
