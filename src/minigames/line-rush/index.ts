import type { GameModule } from '../types';
import { createSim, type LineRushSim } from './sim';
import { createView } from './view';
import './style.css';

export default { createSim, createView } satisfies GameModule<LineRushSim>;
