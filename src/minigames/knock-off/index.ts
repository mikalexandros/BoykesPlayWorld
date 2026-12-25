import type { GameModule } from '../types';
import { createSim, type KnockOffSim } from './sim';
import { createView } from './view';

export default { createSim, createView } satisfies GameModule<KnockOffSim>;
