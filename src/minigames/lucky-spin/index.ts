import type { GameModule } from '../types';
import { LuckySpinSim } from './sim';
import { LuckySpinView } from './view';

const game: GameModule<LuckySpinSim> = { createSim: (c) => new LuckySpinSim(c), createView: (ctx) => new LuckySpinView(ctx) };
export default game;
