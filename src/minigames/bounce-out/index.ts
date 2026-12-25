import type { GameModule } from '../types';
import { createSim, type BounceSim } from './sim';
import { createView } from './view';

export default { createSim, createView } satisfies GameModule<BounceSim>;
