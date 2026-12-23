import type { GameModule } from '../types';
import { BalancePanicSim } from './sim';
import { BalancePanicView } from './view';

const game: GameModule<BalancePanicSim> = { createSim: (c) => new BalancePanicSim(c), createView: (ctx) => new BalancePanicView(ctx) };
export default game;
