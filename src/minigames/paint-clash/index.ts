import type { GameModule } from '../types';
import { createSim, type PaintClash } from './sim';
import { createView } from './view';

export default { createSim, createView } satisfies GameModule<PaintClash>;
